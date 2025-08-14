import DatePicker from "@/components/partials/inputs/DatePicker";
import DateRangePicker from "@/components/partials/inputs/DateRangePicker";

const Inputs = () => {
    return (
        <div className="flex flex-col gap-4">
            <DatePicker 
                label="Date"
                placeholder="Select a date"
                required
                className="w-full"
                onChange={(date) => console.log(date)}
            />

            <DateRangePicker
                label="Date Range"
                placeholder="Select a date range"
                className="w-full"
                onChange={(date) => console.log(date)}
            />
        </div>
    )
};

export default Inputs;